<?php

namespace App\Console\Commands;

use App\Support\ImageDiagnostics;
use Illuminate\Console\Command;

class ImagesCheck extends Command
{
    protected $signature = 'images:check {--sync : Copy tracked seed images to storage first}';

    protected $description = 'List category/product images referenced in the database but missing on disk';

    public function handle(): int
    {
        if ($this->option('sync')) {
            $this->info('Copied '.ImageDiagnostics::syncSeedImages().' seed image(s).');
        }

        $r = ImageDiagnostics::report();
        $this->line(json_encode($r, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return $r['missing_count'] ? self::FAILURE : self::SUCCESS;
    }
}
