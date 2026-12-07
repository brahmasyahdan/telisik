<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Enums\BugSeverity;
use App\Enums\BugStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PublicBugResource;
use App\Models\Bug;
use App\Models\Project;
use App\Support\PublicBugCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Halaman bug publik (tanpa login). Hanya project dengan `public_bugs_enabled` dan bug dengan
 * `is_public` = true. Rate limited dan di-cache.
 *
 * @group Publik
 *
 * @unauthenticated
 */
class PublicBugController extends Controller
{
    private const SORTS = ['created_at', '-created_at', 'updated_at', '-updated_at', 'number', '-number', 'severity', '-severity'];

    /**
     * Info project & ringkasan bug publik.
     *
     * @response {"data": {"slug": "telisik", "name": "Telisik", "description": null, "noindex": true, "stats": {"total": 5, "active": 2, "by_status": {"open": 2, "resolved": 3}, "active_by_severity": {"critical": 1, "major": 1}}}}
     */
    public function project(string $slug): JsonResponse
    {
        $project = $this->findProject($slug);

        $data = PublicBugCache::remember($project->id, 'project', function () use ($project) {
            $byStatus = $this->publicBugs($project)
                ->select('status', DB::raw('count(*) as total'))
                ->groupBy('status')->pluck('total', 'status')->map(fn ($v) => (int) $v);
            $bySeverity = $this->publicBugs($project)
                ->whereIn('status', BugStatus::active())
                ->select('severity', DB::raw('count(*) as total'))
                ->groupBy('severity')->pluck('total', 'severity')->map(fn ($v) => (int) $v);

            return [
                'slug' => $project->slug,
                'name' => $project->name,
                'description' => $project->description,
                'noindex' => $project->public_bugs_noindex,
                'stats' => [
                    'total' => $byStatus->sum(),
                    'active' => $bySeverity->sum(),
                    'by_status' => (object) $byStatus->all(),
                    'active_by_severity' => (object) $bySeverity->all(),
                ],
            ];
        });

        return $this->respond(['data' => $data]);
    }

    /**
     * Daftar bug publik.
     *
     * @queryParam q string Cari judul/ringkasan publik, atau nomor (`12` / `#12`).
     * @queryParam status[] string `active` (open+in_progress+reopened) atau status bug.
     * @queryParam severity[] string Severity bug.
     * @queryParam sort string `created_at`, `updated_at`, `number`, `severity` (awalan `-` = menurun). Default `-created_at`.
     * @queryParam page integer Halaman.
     * @queryParam per_page integer Maks 50. Default 20.
     */
    public function index(Request $request, string $slug): JsonResponse
    {
        $project = $this->findProject($slug);
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'array', 'max:6'],
            'status.*' => [Rule::in([...BugStatus::values(), 'active'])],
            'severity' => ['nullable', 'array', 'max:4'],
            'severity.*' => [Rule::enum(BugSeverity::class)],
            'sort' => ['nullable', Rule::in(self::SORTS)],
            'page' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);
        ksort($data);

        $body = PublicBugCache::remember($project->id, 'index:'.json_encode($data), function () use ($project, $data, $request) {
            $query = $this->publicBugs($project);

            if (filled($data['q'] ?? null)) {
                $this->search($query, trim($data['q']));
            }
            if (! empty($data['status'])) {
                $statuses = collect($data['status'])
                    ->flatMap(fn ($s) => $s === 'active' ? array_map(fn ($a) => $a->value, BugStatus::active()) : [$s])
                    ->unique()->values()->all();
                $query->whereIn('status', $statuses);
            }
            if (! empty($data['severity'])) {
                $query->whereIn('severity', $data['severity']);
            }
            $this->sort($query, $data['sort'] ?? '-created_at');

            $paginator = $query->paginate((int) ($data['per_page'] ?? 20))->withQueryString();

            return PublicBugResource::collection($paginator)->response($request)->getData(true);
        });

        return $this->respond($body);
    }

    /**
     * Detail bug publik berdasarkan nomor bug.
     */
    public function show(string $slug, int $number): JsonResponse
    {
        $project = $this->findProject($slug);

        $data = PublicBugCache::remember($project->id, "show:{$number}", function () use ($project, $number) {
            $bug = $this->publicBugs($project)->where('number', $number)->first();

            return $bug === null ? null : (new PublicBugResource($bug))->resolve();
        });
        abort_if($data === null, 404);

        return $this->respond(['data' => $data]);
    }

    private function findProject(string $slug): Project
    {
        return Project::query()
            ->where('slug', $slug)
            ->where('public_bugs_enabled', true)
            ->firstOrFail();
    }

    private function publicBugs(Project $project): Builder
    {
        return Bug::query()->whereBelongsTo($project)->where('is_public', true);
    }

    /**
     * Hanya judul dan ringkasan publik yang dicari (deskripsi internal tidak ikut agar isinya
     * tidak bisa ditebak lewat hasil pencarian).
     */
    private function search(Builder $query, string $term): void
    {
        if (preg_match('/^#?(\d{1,9})$/', $term, $m)) {
            $query->where(fn ($q) => $q->where('number', (int) $m[1])->orWhereLike('title', '%'.$m[1].'%'));

            return;
        }
        $like = '%'.addcslashes($term, '%_\\').'%';
        $query->where(fn ($q) => $q->whereLike('title', $like)->orWhereLike('public_summary', $like));
    }

    private function sort(Builder $query, string $sort): void
    {
        $direction = str_starts_with($sort, '-') ? 'desc' : 'asc';
        $column = ltrim($sort, '-');

        if ($column === 'severity') {
            // asc = paling parah dulu
            $cases = collect(BugSeverity::values())->map(fn ($v, $i) => "WHEN '{$v}' THEN {$i}")->implode(' ');
            $query->orderByRaw("CASE severity {$cases} END {$direction}");
        } else {
            $query->orderBy($column, $direction);
        }
        $query->orderBy('number', 'desc');
    }

    /**
     * @param  array<string, mixed>  $body
     */
    private function respond(array $body): JsonResponse
    {
        return response()->json($body)
            ->header('Cache-Control', 'public, max-age=60')
            ->header('X-Robots-Tag', 'noindex');
    }
}
