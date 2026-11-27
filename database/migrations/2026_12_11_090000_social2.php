<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module social 2 : le boss de la semaine (vie commune à tout le serveur), les meilleurs amis,
 * le journal du serveur (les exploits de tout le monde) et la galerie de photos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('world_bosses', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('week')->unique(); // semaine ISO
            $table->unsignedTinyInteger('boss')->default(0); // lequel des boss (chacun son tour)
            $table->unsignedBigInteger('max_hp');
            $table->unsignedBigInteger('hp');
            $table->string('status', 10)->default('on'); // on, won (vaincu)
            $table->timestamps();
        });
        Schema::create('world_boss_hits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boss_id')->constrained('world_bosses')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->unsignedBigInteger('dmg')->default(0); // dégâts de toute la semaine
            $table->string('day', 10)->default(''); // jour (Paris) des dégâts du jour
            $table->unsignedBigInteger('day_dmg')->default(0);
            $table->unsignedBigInteger('hit_ms')->default(0); // dernier envoi (ms)
            $table->boolean('claimed')->default(false);
            $table->timestamps();
            $table->unique(['boss_id', 'user_id']);
        });
        Schema::create('best_friends', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete(); // qui choisit
            $table->foreignId('friend_id')->constrained('users')->cascadeOnDelete(); // son meilleur ami choisi
            $table->timestamps();
        });
        Schema::create('server_news', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('pseudo', 32);
            $table->string('type', 20);
            $table->string('text', 200); // écrit par le serveur à partir du type et des paramètres
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
        Schema::create('photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('caption', 60)->default('');
            $table->longText('data'); // data:image/jpeg;base64,…
            $table->unsignedInteger('votes')->default(0);
            $table->timestamps();
        });
        Schema::create('photo_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('photo_id')->constrained('photos')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['photo_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_votes');
        Schema::dropIfExists('photos');
        Schema::dropIfExists('server_news');
        Schema::dropIfExists('best_friends');
        Schema::dropIfExists('world_boss_hits');
        Schema::dropIfExists('world_bosses');
    }
};
