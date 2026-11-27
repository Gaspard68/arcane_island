<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Brouillon 69 : fantômes des records des courses (le meilleur trajet de chaque joueur, par course). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('race_ghosts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('course', 10); // sol, ciel, bateau
            $table->unsignedInteger('ms');
            $table->string('mount', 40)->default('');
            $table->longText('path'); // [[x, hauteur, z], …] un point toutes les 200 ms
            $table->timestamps();
            $table->unique(['user_id', 'course']);
            $table->index(['course', 'ms']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('race_ghosts');
    }
};
