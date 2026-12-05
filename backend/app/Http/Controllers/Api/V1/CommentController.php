<?php

namespace App\Http\Controllers\Api\V1;

use App\Contracts\BelongsToProject;
use App\Http\Controllers\Controller;
use App\Http\Resources\CommentResource;
use App\Models\Bug;
use App\Models\Comment;
use App\Models\TestCase;
use App\Models\TestRunCase;
use App\Support\RichText;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * @group Komentar
 */
class CommentController extends Controller
{
    /**
     * Komentar test case (terlama dulu).
     */
    public function indexForCase(TestCase $testCase): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $testCase);

        return $this->listFor($testCase);
    }

    /**
     * Tambah komentar pada test case (Reporter+). `body` berupa HTML dari rich text editor.
     */
    public function storeForCase(Request $request, TestCase $testCase): JsonResponse
    {
        $this->authorizeProject('report', $testCase);

        return $this->storeFor($request, $testCase);
    }

    /**
     * Komentar run case (terlama dulu).
     */
    public function indexForRunCase(TestRunCase $runCase): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $runCase);

        return $this->listFor($runCase);
    }

    /**
     * Tambah komentar pada run case (Reporter+).
     */
    public function storeForRunCase(Request $request, TestRunCase $runCase): JsonResponse
    {
        $this->authorizeProject('report', $runCase);

        return $this->storeFor($request, $runCase);
    }

    /**
     * Komentar internal bug (terlama dulu). Tidak pernah tampil di halaman publik.
     */
    public function indexForBug(Bug $bug): AnonymousResourceCollection
    {
        $this->authorizeProject('view', $bug);

        return $this->listFor($bug);
    }

    /**
     * Tambah komentar pada bug (Reporter+).
     */
    public function storeForBug(Request $request, Bug $bug): JsonResponse
    {
        $this->authorizeProject('report', $bug);

        return $this->storeFor($request, $bug);
    }

    /**
     * Ubah komentar (hanya penulis atau Admin).
     */
    public function update(Request $request, Comment $comment): CommentResource
    {
        $this->authorizeAuthor($request, $comment);
        $comment->update(['body' => $this->validatedBody($request)]);

        return new CommentResource($comment->load('user'));
    }

    /**
     * Hapus komentar (hanya penulis atau Admin).
     */
    public function destroy(Request $request, Comment $comment): Response
    {
        $this->authorizeAuthor($request, $comment);
        $comment->delete();

        return response()->noContent();
    }

    protected function listFor(Model&BelongsToProject $parent): AnonymousResourceCollection
    {
        return CommentResource::collection(
            Comment::query()->whereMorphedTo('commentable', $parent)->with('user')->oldest('id')->get()
        );
    }

    protected function storeFor(Request $request, Model&BelongsToProject $parent): JsonResponse
    {
        $comment = new Comment(['body' => $this->validatedBody($request)]);
        $comment->commentable()->associate($parent);
        $comment->project_id = $parent->owningProject()->id;
        $comment->user_id = $request->user()->id;
        $comment->save();

        return (new CommentResource($comment->load('user')))->response()->setStatusCode(Response::HTTP_CREATED);
    }

    private function validatedBody(Request $request): string
    {
        $request->validate(['body' => ['required', 'string', 'max:20000']]);
        $body = RichText::sanitize($request->input('body'));

        if ($body === null) {
            throw ValidationException::withMessages(['body' => __('validation.required', ['attribute' => 'body'])]);
        }

        return $body;
    }

    private function authorizeAuthor(Request $request, Comment $comment): void
    {
        $user = $request->user();
        abort_unless($user->id === $comment->user_id || $user->isAdmin(), Response::HTTP_FORBIDDEN);
    }
}
