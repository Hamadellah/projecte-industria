<?php

namespace App\Console\Commands;

use App\Support\ImageDiagnostics;
use Illuminate\Console\Command;

class ImagesCheck extends Command
{
    protected $signature = 'images:check {--sync : Copy tracked seed images to storage first} {--repair : Repoint missing/null images to the seed images}';

    protected $description = 'List category/product images referenced in the database but missing on disk';

    public function handle(): int
    {
        if ($this->option('sync')) {
            $this->info('Copied '.ImageDiagnostics::syncSeedImages().' seed image(s).');
        }

        if ($this->option('repair')) {
            $this->info('Repaired: '.json_encode(ImageDiagnostics::repairMissing()));
        }

        $r = ImageDiagnostics::report();
        $this->line(json_encode($r, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return $r['missing_count'] ? self::FAILURE : self::SUCCESS;
    }
}
