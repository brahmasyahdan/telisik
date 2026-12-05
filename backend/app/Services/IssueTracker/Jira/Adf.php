<?php

namespace App\Services\IssueTracker\Jira;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMText;

/**
 * Pembentuk Atlassian Document Format (ADF) — format rich text Jira Cloud REST API v3.
 * Mengubah HTML hasil sanitasi `RichText` (p, heading, list, quote, code, tabel, link)
 * menjadi node ADF. Elemen yang tidak didukung diturunkan menjadi teks.
 */
class Adf
{
    private const LIST_ITEM_BLOCKS = ['paragraph', 'bulletList', 'orderedList', 'codeBlock'];

    private const QUOTE_BLOCKS = ['paragraph', 'bulletList', 'orderedList', 'codeBlock'];

    private const CELL_BLOCKS = ['paragraph', 'bulletList', 'orderedList', 'codeBlock', 'heading', 'rule', 'blockquote'];

    /**
     * @param  list<array<string, mixed>>  $blocks
     * @return array<string, mixed>
     */
    public static function doc(array $blocks): array
    {
        return ['type' => 'doc', 'version' => 1, 'content' => $blocks === [] ? [self::paragraph([])] : array_values($blocks)];
    }

    /**
     * @param  list<array<string, mixed>>  $content
     * @return array<string, mixed>
     */
    public static function paragraph(array $content): array
    {
        return ['type' => 'paragraph', 'content' => array_values($content)];
    }

    /**
     * @param  list<array<string, mixed>>  $content
     * @return array<string, mixed>
     */
    public static function heading(int $level, array $content): array
    {
        return ['type' => 'heading', 'attrs' => ['level' => max(1, min(6, $level))], 'content' => array_values($content)];
    }

    /**
     * @param  list<array<string, mixed>>  $marks
     * @return array<string, mixed>
     */
    public static function text(string $text, array $marks = []): array
    {
        $node = ['type' => 'text', 'text' => $text];
        if ($marks !== []) {
            $node['marks'] = array_values($marks);
        }

        return $node;
    }

    /**
     * @return array<string, mixed>
     */
    public static function link(string $text, string $href): array
    {
        return self::text($text, [['type' => 'link', 'attrs' => ['href' => $href]]]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function strong(string $text): array
    {
        return self::text($text, [['type' => 'strong']]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function hardBreak(): array
    {
        return ['type' => 'hardBreak'];
    }

    /**
     * Ubah HTML (sudah disanitasi) menjadi daftar node blok ADF.
     *
     * @return list<array<string, mixed>>
     */
    public static function fromHtml(?string $html): array
    {
        if ($html === null || trim($html) === '') {
            return [];
        }

        $dom = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $dom->loadHTML('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'.$html.'</body></html>');
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $body = $dom->getElementsByTagName('body')->item(0);

        return $body === null ? [] : (new self)->blocks($body);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function blocks(DOMNode $parent): array
    {
        $blocks = [];
        $inline = [];
        $flush = function () use (&$blocks, &$inline) {
            $content = $this->trimInline($inline);
            if ($content !== []) {
                $blocks[] = self::paragraph($content);
            }
            $inline = [];
        };

        foreach ($parent->childNodes as $node) {
            if ($node instanceof DOMElement && $this->isBlock($node)) {
                $flush();
                array_push($blocks, ...$this->block($node));
            } else {
                array_push($inline, ...$this->inline($node, []));
            }
        }
        $flush();

        return $blocks;
    }

    private function isBlock(DOMElement $el): bool
    {
        return in_array(strtolower($el->tagName), [
            'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'hr', 'table',
        ], true);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function block(DOMElement $el): array
    {
        $tag = strtolower($el->tagName);

        return match ($tag) {
            'p' => [self::paragraph($this->trimInline($this->inlineChildren($el, [])))],
            'h1', 'h2', 'h3', 'h4', 'h5', 'h6' => [self::heading((int) $tag[1], $this->trimInline($this->inlineChildren($el, [])))],
            'ul', 'ol' => [$this->listNode($el, $tag === 'ol')],
            'li' => $this->blocks($el),
            'blockquote' => [['type' => 'blockquote', 'content' => $this->nonEmpty($this->restrict($this->blocks($el), self::QUOTE_BLOCKS))]],
            'pre' => [$this->codeBlock($el)],
            'hr' => [['type' => 'rule']],
            'table' => [$this->table($el)],
            default => $this->blocks($el),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function listNode(DOMElement $el, bool $ordered): array
    {
        $items = [];
        foreach ($el->childNodes as $child) {
            if ($child instanceof DOMElement && strtolower($child->tagName) === 'li') {
                $items[] = ['type' => 'listItem', 'content' => $this->nonEmpty($this->restrict($this->blocks($child), self::LIST_ITEM_BLOCKS))];
            }
        }
        if ($items === []) {
            $items[] = ['type' => 'listItem', 'content' => [self::paragraph([])]];
        }

        $node = ['type' => $ordered ? 'orderedList' : 'bulletList', 'content' => $items];
        if ($ordered) {
            $node['attrs'] = ['order' => max(1, (int) ($el->getAttribute('start') ?: 1))];
        }

        return $node;
    }

    /**
     * @return array<string, mixed>
     */
    private function codeBlock(DOMElement $el): array
    {
        $text = rtrim($el->textContent, "\n");

        return $text === ''
            ? ['type' => 'codeBlock']
            : ['type' => 'codeBlock', 'content' => [self::text($text)]];
    }

    /**
     * @return array<string, mixed>
     */
    private function table(DOMElement $el): array
    {
        $rows = [];
        foreach ($el->getElementsByTagName('tr') as $tr) {
            $cells = [];
            foreach ($tr->childNodes as $cell) {
                if (! $cell instanceof DOMElement || ! in_array(strtolower($cell->tagName), ['td', 'th'], true)) {
                    continue;
                }
                $node = [
                    'type' => strtolower($cell->tagName) === 'th' ? 'tableHeader' : 'tableCell',
                    'content' => $this->nonEmpty($this->restrict($this->blocks($cell), self::CELL_BLOCKS)),
                ];
                $attrs = array_filter([
                    'colspan' => max(1, (int) $cell->getAttribute('colspan')),
                    'rowspan' => max(1, (int) $cell->getAttribute('rowspan')),
                ], fn (int $v) => $v > 1);
                if ($attrs !== []) {
                    $node['attrs'] = $attrs;
                }
                $cells[] = $node;
            }
            if ($cells !== []) {
                $rows[] = ['type' => 'tableRow', 'content' => $cells];
            }
        }

        return $rows === []
            ? self::paragraph([])
            : ['type' => 'table', 'content' => $rows];
    }

    /**
     * @param  list<array<string, mixed>>  $marks
     * @return list<array<string, mixed>>
     */
    private function inlineChildren(DOMNode $el, array $marks): array
    {
        $nodes = [];
        foreach ($el->childNodes as $child) {
            array_push($nodes, ...$this->inline($child, $marks));
        }

        return $nodes;
    }

    /**
     * @param  list<array<string, mixed>>  $marks
     * @return list<array<string, mixed>>
     */
    private function inline(DOMNode $node, array $marks): array
    {
        if ($node instanceof DOMText) {
            $text = preg_replace('/\s+/u', ' ', $node->nodeValue ?? '');

            return $text === '' ? [] : [self::text($text, $this->normalizeMarks($marks))];
        }
        if (! $node instanceof DOMElement) {
            return [];
        }

        $tag = strtolower($node->tagName);
        $mark = match ($tag) {
            'strong', 'b' => ['type' => 'strong'],
            'em', 'i' => ['type' => 'em'],
            'u' => ['type' => 'underline'],
            's', 'del', 'strike' => ['type' => 'strike'],
            'code' => ['type' => 'code'],
            'a' => $this->safeHref($node->getAttribute('href')) ? ['type' => 'link', 'attrs' => ['href' => $node->getAttribute('href')]] : null,
            default => null,
        };

        return match (true) {
            $tag === 'br' => [self::hardBreak()],
            $tag === 'img' => $this->image($node, $marks),
            $this->isBlock($node) => $this->inlineChildren($node, $marks),
            default => $this->inlineChildren($node, $mark === null ? $marks : [...$marks, $mark]),
        };
    }

    /**
     * Gambar tidak diunggah sebagai media; diganti teks (tautan bila URL http/https).
     *
     * @param  list<array<string, mixed>>  $marks
     * @return list<array<string, mixed>>
     */
    private function image(DOMElement $img, array $marks): array
    {
        $src = $img->getAttribute('src');
        $label = '['.(trim($img->getAttribute('alt')) ?: 'image').']';
        if (preg_match('#^https?://#i', $src)) {
            $marks[] = ['type' => 'link', 'attrs' => ['href' => $src]];
        }

        return [self::text($label, $this->normalizeMarks($marks))];
    }

    private function safeHref(string $href): bool
    {
        return (bool) preg_match('#^(https?://|mailto:)#i', $href);
    }

    /**
     * Hapus mark ganda; mark `code` hanya boleh digabung dengan `link`.
     *
     * @param  list<array<string, mixed>>  $marks
     * @return list<array<string, mixed>>
     */
    private function normalizeMarks(array $marks): array
    {
        $unique = [];
        foreach ($marks as $mark) {
            $unique[$mark['type']] = $mark;
        }
        if (isset($unique['code'])) {
            $unique = array_intersect_key($unique, ['code' => true, 'link' => true]);
        }

        return array_values($unique);
    }

    /**
     * Buang spasi di awal/akhir paragraf.
     *
     * @param  list<array<string, mixed>>  $nodes
     * @return list<array<string, mixed>>
     */
    private function trimInline(array $nodes): array
    {
        while ($nodes !== [] && ($nodes[0]['type'] === 'text') && ltrim($nodes[0]['text']) === '') {
            array_shift($nodes);
        }
        while ($nodes !== [] && ($nodes[count($nodes) - 1]['type'] === 'text') && rtrim($nodes[count($nodes) - 1]['text']) === '') {
            array_pop($nodes);
        }
        if ($nodes !== [] && $nodes[0]['type'] === 'text') {
            $nodes[0]['text'] = ltrim($nodes[0]['text']);
        }
        $last = count($nodes) - 1;
        if ($last >= 0 && $nodes[$last]['type'] === 'text') {
            $nodes[$last]['text'] = rtrim($nodes[$last]['text']);
        }

        return array_values($nodes);
    }

    /**
     * Turunkan blok yang tidak diizinkan di dalam induknya (mis. heading di list item → paragraf).
     *
     * @param  list<array<string, mixed>>  $blocks
     * @param  list<string>  $allowed
     * @return list<array<string, mixed>>
     */
    private function restrict(array $blocks, array $allowed): array
    {
        $result = [];
        foreach ($blocks as $block) {
            if (in_array($block['type'], $allowed, true)) {
                $result[] = $block;
            } elseif ($block['type'] === 'heading') {
                $result[] = self::paragraph($block['content'] ?? []);
            } elseif (isset($block['content']) && in_array($block['type'], ['blockquote'], true)) {
                array_push($result, ...$this->restrict($block['content'], $allowed));
            } elseif ($block['type'] === 'table') {
                $result[] = self::paragraph([self::text(trim($this->plainText($block)) ?: ' ')]);
            }
        }

        return $result;
    }

    /**
     * @param  list<array<string, mixed>>  $blocks
     * @return list<array<string, mixed>>
     */
    private function nonEmpty(array $blocks): array
    {
        return $blocks === [] ? [self::paragraph([])] : $blocks;
    }

    /**
     * @param  array<string, mixed>  $node
     */
    private function plainText(array $node): string
    {
        if (($node['type'] ?? null) === 'text') {
            return $node['text'];
        }

        return implode(' ', array_map(fn ($child) => $this->plainText($child), $node['content'] ?? []));
    }
}
