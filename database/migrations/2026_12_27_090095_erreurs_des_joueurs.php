<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.261 : les erreurs du jeu sur les appareils des joueurs, envoyées au serveur pour que les rois les voient. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_errors', function (Blueprint $t) {
            $t->id();
            $t->string('hash', 40)->unique(); // la même erreur (message, fichier, ligne) n'est gardée qu'une fois, avec un compteur
            $t->string('message', 300);
            $t->string('source', 200)->nullable();
            $t->unsignedInteger('line')->nullable();
            $t->text('stack')->nullable();
            $t->string('version', 20)->nullable();
            $t->string('pseudo', 32)->nullable(); // le dernier joueur qui l'a eue (null : un invité)
            $t->string('ua', 200)->nullable();
            $t->unsignedInteger('count')->default(1);
            $t->timestamps(); // created_at : la première fois, updated_at : la dernière fois
            $t->index('updated_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_errors');
    }
};
