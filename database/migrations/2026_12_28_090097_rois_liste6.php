<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 6 : annonces programmées (elles s'affichent à l'heure choisie) et joueurs connectés heure par heure. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('announcements', function (Blueprint $t) {
            $t->timestamp('starts_at')->nullable()->index(); // vide = tout de suite
        });
        Schema::create('online_hours', function (Blueprint $t) {
            $t->id();
            $t->string('hour', 13)->unique(); // 2026-12-28 21 (heure de Paris)
            $t->unsignedInteger('accounts')->default(0);
            $t->unsignedInteger('guests')->default(0);
            $t->unsignedInteger('total')->default(0);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('online_hours');
        Schema::table('announcements', function (Blueprint $t) {
            $t->dropIndex(['starts_at']);
            $t->dropColumn('starts_at');
        });
    }
};
