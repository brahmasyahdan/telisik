<?php

use App\Services\IssueTracker\Jira\Adf;

it('converts sanitized rich text html to atlassian document format', function () {
    $blocks = Adf::fromHtml(
        '<h2>Judul</h2><p>Halo <strong>tebal <em>miring</em></strong> <a href="https://x.test">tautan</a><br>baris</p>'
        .'<ul><li><p>satu</p><ul><li><p>anak</p></li></ul></li></ul>'
        .'<ol start="3"><li><h3>tiga</h3></li></ol>'
        .'<pre><code>kode();</code></pre><blockquote><p>kutip</p></blockquote><hr>'
        .'<table><tr><th>A</th><td colspan="2">B</td></tr></table>'
        .'<p><code><strong>x</strong></code> <img src="data:image/png;base64,AA" alt="ss"></p>'
    );

    expect($blocks[0])->toBe(['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [['type' => 'text', 'text' => 'Judul']]])
        ->and($blocks[1]['content'])->toBe([
            ['type' => 'text', 'text' => 'Halo '],
            ['type' => 'text', 'text' => 'tebal ', 'marks' => [['type' => 'strong']]],
            ['type' => 'text', 'text' => 'miring', 'marks' => [['type' => 'strong'], ['type' => 'em']]],
            ['type' => 'text', 'text' => ' '],
            ['type' => 'text', 'text' => 'tautan', 'marks' => [['type' => 'link', 'attrs' => ['href' => 'https://x.test']]]],
            ['type' => 'hardBreak'],
            ['type' => 'text', 'text' => 'baris'],
        ])
        ->and($blocks[2]['type'])->toBe('bulletList')
        ->and($blocks[2]['content'][0]['content'][1]['type'])->toBe('bulletList')
        ->and($blocks[3]['attrs'])->toBe(['order' => 3])
        // heading tidak boleh di dalam list item → paragraf
        ->and($blocks[3]['content'][0]['content'][0]['type'])->toBe('paragraph')
        ->and($blocks[4])->toBe(['type' => 'codeBlock', 'content' => [['type' => 'text', 'text' => 'kode();']]])
        ->and($blocks[5]['type'])->toBe('blockquote')
        ->and($blocks[6])->toBe(['type' => 'rule'])
        ->and($blocks[7]['content'][0]['content'][0]['type'])->toBe('tableHeader')
        ->and($blocks[7]['content'][0]['content'][1]['attrs'])->toBe(['colspan' => 2])
        // code hanya boleh bersama link; gambar data: menjadi teks
        ->and($blocks[8]['content'][0])->toBe(['type' => 'text', 'text' => 'x', 'marks' => [['type' => 'code']]])
        ->and($blocks[8]['content'][2])->toBe(['type' => 'text', 'text' => '[ss]']);

    expect(Adf::fromHtml(null))->toBe([])
        ->and(Adf::fromHtml('teks <b>lepas</b>'))->toBe([['type' => 'paragraph', 'content' => [
            ['type' => 'text', 'text' => 'teks '], ['type' => 'text', 'text' => 'lepas', 'marks' => [['type' => 'strong']]],
        ]]])
        ->and(Adf::doc([]))->toBe(['type' => 'doc', 'version' => 1, 'content' => [['type' => 'paragraph', 'content' => []]]]);
});
