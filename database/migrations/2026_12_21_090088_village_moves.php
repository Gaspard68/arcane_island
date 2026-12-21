<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.235 : chaque habitant peut demander à déplacer sa maison sur un autre terrain du village ; le chef accepte ou refuse. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('village_members', 'want_slot')) {
            Schema::table('village_members', function (Blueprint $t) {
                $t->unsignedTinyInteger('want_slot')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::table('village_members', fn (Blueprint $t) => $t->dropColumn('want_slot'));
    }
};
