<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Joueurs invités (sans compte) : le jeu envoie de temps en temps un numéro anonyme et quelques infos, pour le tableau des admins.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guests', function (Blueprint $table) {
            $table->id();
            $table->string('key', 40)->unique();
            $table->unsignedInteger('level')->default(1);
            $table->double('gold')->default(0);
            $table->unsignedBigInteger('power')->default(0);
            $table->string('world', 60)->nullable();
            $table->string('device', 10)->nullable();
            $table->unsignedInteger('playtime')->default(0); // en secondes
            $table->timestamp('last_seen_at')->nullable()->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guests');
    }
};
