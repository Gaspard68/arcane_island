<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Météo choisie par un admin pour tous les joueurs (une seule ligne) : surface, sous l'eau, espace et saison
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('world_weather', function (Blueprint $table) {
            $table->id();
            $table->string('air', 80)->nullable();
            $table->string('eau', 80)->nullable();
            $table->string('espace', 80)->nullable();
            $table->string('season', 20)->nullable();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete(); // l'admin qui l'a choisie
            $table->string('pseudo');
            $table->unsignedBigInteger('seen_at'); // dernier signal de l'admin (ms)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('world_weather');
    }
};
