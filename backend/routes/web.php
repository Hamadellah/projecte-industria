<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

// Fallback when `php artisan storage:link` has not been run (e.g. Windows without symlink rights).
// A real public/storage link is served directly by the web server and bypasses this route.
Route::get('/storage/{path}', function (string $path) {
    $disk = Storage::disk('public');

    abort_if(str_contains($path, '..') || ! $disk->exists($path), 404);

    return $disk->response($path, null, [
        'Access-Control-Allow-Origin' => '*',
        'Cross-Origin-Resource-Policy' => 'cross-origin',
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*');

Route::get('/', function () {
    return view('welcome');
});
