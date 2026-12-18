<?php

namespace App\Support;

use App\Models\Category;
use App\Models\ProductImage;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class ImageDiagnostics
{
    private static bool $ensured = false;

    // Self-healing on first web request after a (re)deploy: ensures seed images exist and DB rows
    // pointing to missing files are repaired. A marker in storage/framework makes it a one-off per disk.
    public static function ensure(): void
    {
        if (self::$ensured) {
            return;
        }
        self::$ensured = true;

        try {
            $dir = database_path('seed-images');
            if (! File::isDirectory($dir)) {
                return;
            }
            $marker = storage_path('framework/images-ensured.flag');
            $hash = md5(implode('|', array_map(fn ($f) => $f->getRelativePathname(), File::allFiles($dir))));
            if (is_file($marker) && trim((string) file_get_contents($marker)) === $hash) {
                return;
            }
            self::syncSeedImages();
            self::repairMissing();
            @file_put_contents($marker, $hash);
        } catch (\Throwable $e) {
            // Never break a request because of image maintenance.
        }
    }

    // Tracked seed image used when an uploaded file is gone from the (ephemeral) disk.
    public static function fallbackFor(string $path): ?string
    {
        $folder = str_starts_with($path, 'categories/') ? 'categories' : (str_starts_with($path, 'products/') ? 'products' : null);
        if (! $folder || ! preg_match('/\.(jpe?g|png|webp)$/i', $path)) {
            return null;
        }
        $files = glob(database_path("seed-images/$folder/*.*")) ?: [];
        sort($files);

        return $files ? $files[abs(crc32($path)) % count($files)] : null;
    }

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

    // Repoints categories/products whose image is null or missing on disk to the shipped seed images.
    public static function repairMissing(): array
    {
        $disk = Storage::disk('public');
        $pool = fn (string $dir) => collect($disk->files($dir))
            ->filter(fn ($f) => preg_match('/\.(jpe?g|png|webp)$/i', $f))
            ->sort()->values();
        $cats = $pool('categories');
        $prods = $pool('products');
        $exists = fn (?string $p) => $p && (preg_match('#^https?://#i', $p)
            || $disk->exists(preg_replace('#^/?(public/)?(storage/)?#', '', $p)));
        $fixed = ['categories' => 0, 'products' => 0];

        if ($cats->isNotEmpty()) {
            foreach (Category::orderBy('id')->get() as $i => $c) {
                if (! $exists($c->image)) {
                    $c->update(['image' => $cats[$i % $cats->count()]]);
                    $fixed['categories']++;
                }
            }
        }

        if ($prods->isNotEmpty()) {
            foreach (\App\Models\Product::orderBy('id')->get() as $i => $p) {
                $p->productImages()->get()->each(function ($img) use ($exists, &$fixed) {
                    if (! $exists($img->image_path)) {
                        $img->delete();
                        $fixed['products']++;
                    }
                });
                if ($p->productImages()->count() === 0) {
                    $p->productImages()->create([
                        'image_path' => $prods[$i % $prods->count()],
                        'is_main' => true,
                        'position' => 1,
                    ]);
                    $fixed['products']++;
                } elseif (! $p->productImages()->where('is_main', true)->exists()) {
                    $p->productImages()->orderBy('position')->first()->update(['is_main' => true]);
                }
            }
        }

        return $fixed;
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
