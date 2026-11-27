<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Brouillon 67 : petites annonces (chercher un ami, une guilde, un échange ; 3 jours). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('classifieds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('kind', 10); // ami, guilde, echange
            $table->string('text', 100);
            $table->unsignedSmallInteger('level')->default(1); // niveau de l'auteur quand il a posé l'annonce
            $table->unsignedSmallInteger('reports')->default(0);
            $table->timestamp('removed_at')->nullable(); // remplacée ou effacée (comptée quand même dans les 3 par jour)
            $table->timestamps();
            $table->index(['kind', 'created_at']);
            $table->index(['user_id', 'created_at']);
        });
        Schema::create('classified_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classified_id')->constrained('classifieds')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['classified_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('classified_reports');
        Schema::dropIfExists('classifieds');
    }
};
