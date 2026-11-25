<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2.71 : les ordres d'un roi qui observe un invité (bouger, attaquer, ouvrir un menu…), lus par le jeu de l'invité
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guest_cmds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guest_id')->constrained('guests')->cascadeOnDelete();
            $table->text('cmd');
            $table->timestamp('created_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guest_cmds');
    }
};
