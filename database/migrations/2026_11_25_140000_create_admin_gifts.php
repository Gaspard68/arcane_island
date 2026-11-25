<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Argent envoyé par un admin à un joueur : gardé ici jusqu'à ce que le jeu du joueur le récupère.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_gifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('gold');
            $table->string('from_pseudo', 32);
            $table->string('note', 200)->nullable();
            $table->timestamp('claimed_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'claimed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_gifts');
    }
};
