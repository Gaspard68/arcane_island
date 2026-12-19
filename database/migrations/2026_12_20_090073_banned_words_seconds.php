<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** La durée du ban des mots interdits passe en secondes (au choix : 10 s, 30 s, 5 mois…). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banned_words', function (Blueprint $table) {
            $table->unsignedBigInteger('seconds')->nullable(); // durée du ban ; vide = définitif
        });
        DB::table('banned_words')->whereNotNull('minutes')->update(['seconds' => DB::raw('minutes * 60')]);
        Schema::table('banned_words', function (Blueprint $table) {
            $table->dropColumn('minutes');
        });
    }

    public function down(): void
    {
        Schema::table('banned_words', function (Blueprint $table) {
            $table->unsignedInteger('minutes')->nullable();
        });
        DB::table('banned_words')->whereNotNull('seconds')->update(['minutes' => DB::raw('MAX(1, seconds / 60)')]);
        Schema::table('banned_words', function (Blueprint $table) {
            $table->dropColumn('seconds');
        });
    }
};
