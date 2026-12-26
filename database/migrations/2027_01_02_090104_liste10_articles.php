<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 10 : le journal des reporters (un article par joueur et par jour). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('articles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 40);
            $t->date('day')->index();
            $t->unsignedTinyInteger('subject'); // le sujet du jour
            $t->string('title', 50);
            $t->string('text', 200);
            $t->longText('photo'); // petite image JPEG, comme dans la galerie
            $t->timestamps();
            $t->unique(['user_id', 'day']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('articles');
    }
};
