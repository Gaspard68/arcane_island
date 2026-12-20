<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.206 : arène 2 contre 2 (une manche « duo », chaque inscrit a une équipe 0 ou 1). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('arena_rounds', function (Blueprint $t) {
            $t->string('mode', 8)->default('ffa');
        });
        Schema::table('arena_entries', function (Blueprint $t) {
            $t->unsignedTinyInteger('team')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('arena_rounds', function (Blueprint $t) {
            $t->dropColumn('mode');
        });
        Schema::table('arena_entries', function (Blueprint $t) {
            $t->dropColumn('team');
        });
    }
};
