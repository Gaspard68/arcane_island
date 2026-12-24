<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.260 : un signalement peut joindre les derniers messages du joueur dans le tchat (la preuve pour les admins). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('player_reports', function (Blueprint $t) {
            $t->json('chat')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('player_reports', function (Blueprint $t) {
            $t->dropColumn('chat');
        });
    }
};
