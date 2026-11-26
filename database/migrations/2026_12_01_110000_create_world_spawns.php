<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Ce qu'un admin fait apparaître (monstres, tornade…) : chaque joueur du même monde le voit apparaître au même endroit
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('world_spawns', function (Blueprint $table) {
            $table->id();
            $table->string('world', 60);
            $table->string('what', 60);
            $table->unsignedTinyInteger('n');
            $table->float('x');
            $table->float('z');
            $table->unsignedInteger('seed');
            $table->unsignedBigInteger('at'); // heure du serveur (ms)
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('world_spawns');
    }
};
