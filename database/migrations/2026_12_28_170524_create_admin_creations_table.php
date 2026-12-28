<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Ce que les admins créent depuis le tableau de bord : univers, armes, monstres, personnages et minerais. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_creations', function (Blueprint $t) {
            $t->id();
            $t->string('kind', 8)->index(); // univers, arme, monstre, pnj, minerai
            $t->string('name', 40);
            $t->json('data');
            $t->boolean('public')->default(false)->index();
            $t->boolean('seen')->default(false); // déjà montrée : des joueurs peuvent en avoir dans leur sac
            $t->boolean('gone')->default(false); // effacée, mais gardée pour ceux qui en ont
            $t->unsignedInteger('rev')->default(1); // grandit à chaque changement
            $t->string('by_pseudo', 32);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_creations');
    }
};
