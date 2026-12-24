<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Idées de la liste 4 : bingo du dimanche. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bingos', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('week')->unique(); // 202652
            $t->timestamp('draw_at')->index();
            $t->json('balls'); // l'ordre du tirage, gardé secret jusqu'à chaque numéro
            $t->json('winners')->nullable();
            $t->unsignedInteger('pot')->default(0);
            $t->boolean('done')->default(false)->index();
            $t->timestamps();
        });
        Schema::create('bingo_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('bingo_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->json('cells');
            $t->timestamps();
            $t->unique(['bingo_id', 'user_id']);
        });
    }

    public function down(): void
    {
        foreach (['bingo_tickets', 'bingos'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
