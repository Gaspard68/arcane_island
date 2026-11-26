<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * 2.157 : le boss géant de session. Toutes les heures (pendant 10 minutes), un boss géant apparaît sur les îles
 * principales : tous les joueurs de la session tapent sur le même boss et sa vie (en %) est commune.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('session_bosses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('mp_sessions')->cascadeOnDelete();
            $table->unsignedBigInteger('slot'); // numéro de l'heure (ms / 3 600 000)
            $table->float('hp')->default(100); // vie restante en %
            $table->string('status', 10)->default('on'); // on, won (vaincu), gone (reparti)
            $table->timestamps();
            $table->unique(['session_id', 'slot']);
        });
        Schema::create('session_boss_hits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boss_id')->constrained('session_bosses')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->float('pct')->default(0); // part de la vie du boss enlevée par ce joueur
            $table->timestamps();
            $table->unique(['boss_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_boss_hits');
        Schema::dropIfExists('session_bosses');
    }
};
