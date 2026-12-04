<?php

it('reports healthy status', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.status', 'ok')
        ->assertJsonPath('data.checks.database.ok', true);
});

it('answers CORS preflight for the frontend origin', function () {
    config(['cors.allowed_origins' => ['http://localhost:3000']]);

    $this->call('OPTIONS', '/api/v1/health', server: [
        'HTTP_ORIGIN' => 'http://localhost:3000',
        'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'GET',
    ])->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
});
