<?php

namespace App\Support;

use App\Models\Category;
use App\Models\ProductImage;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class ImageDiagnostics
{
    // Copies tracked images (database/seed-images) to the public disk when absent.
    public static function syncSeedImages(): int
    {
        $dir = database_path('seed-images');
        $disk = Storage::disk('public');
        $copied = 0;

        if (! File::isDirectory($dir)) {
            return 0;
        }

        foreach (File::allFiles($dir) as $file) {
            $relative = str_replace('\\', '/', $file->getRelativePathname());
            if ($file->getFilename() === '.gitignore' || $disk->exists($relative)) {
                continue;
            }
            $disk->put($relative, File::get($file->getPathname()));
            $copied++;
        }

        return $copied;
    }

    // Lists DB image paths whose file is missing on the public disk.
    public static function report(): array
    {
        $disk = Storage::disk('public');
        $check = function (?string $path) use ($disk) {
            if (! $path || preg_match('#^https?://#i', $path)) {
                return true;
            }
            $clean = preg_replace('#^/?(public/)?(storage/)?#', '', $path);

            return $disk->exists($clean) || $disk->exists(rawurldecode($clean));
        };

        $missing = [];
        $total = 0;

        foreach (Category::select('id', 'name', 'image')->whereNotNull('image')->get() as $c) {
            $total++;
            if (! $check($c->image)) {
                $missing[] = ['type' => 'category', 'id' => $c->id, 'path' => $c->image];
            }
        }
        foreach (ProductImage::select('id', 'product_id', 'image_path')->get() as $i) {
            $total++;
            if (! $check($i->image_path)) {
                $missing[] = ['type' => 'product', 'id' => $i->product_id, 'path' => $i->image_path];
            }
        }

        return [
            'app_url' => config('app.url'),
            'storage_url' => config('filesystems.disks.public.url'),
            'storage_root' => config('filesystems.disks.public.root'),
            'storage_link_exists' => is_link(public_path('storage')) || is_dir(public_path('storage')),
            'total' => $total,
            'missing_count' => count($missing),
            'missing' => $missing,
        ];
    }
}
