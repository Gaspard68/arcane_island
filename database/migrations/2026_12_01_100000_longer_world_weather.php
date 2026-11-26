<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// toutes les météos peuvent se combiner : la liste peut être longue
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('world_weather', function (Blueprint $table) {
            foreach (['air', 'eau', 'espace'] as $c) {
                $table->string($c, 255)->nullable()->change();
            }
        });
    }

    public function down(): void
    {
        Schema::table('world_weather', function (Blueprint $table) {
            foreach (['air', 'eau', 'espace'] as $c) {
                $table->string($c, 80)->nullable()->change();
            }
        });
    }
};
