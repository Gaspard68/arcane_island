<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * 2.165 : les guildes. Un groupe de joueurs avec un nom, un sigle ([LOUP]) affiché au-dessus de la tête, une couleur,
 * un tchat, un coffre commun (argent) et un objectif de la semaine (monstres battus ensemble) qui donne une prime à chacun.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guilds', function (Blueprint $table) {
            $table->id();
            $table->string('name', 24)->unique();
            $table->string('tag', 5)->unique();
            $table->string('color', 7)->default('#7b6cff');
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->boolean('open')->default(true); // tout le monde peut entrer
            $table->unsignedBigInteger('bank')->default(0); // coffre commun (argent)
            $table->unsignedBigInteger('xp')->default(0); // monstres battus depuis la création (niveau de la guilde)
            $table->unsignedInteger('week')->default(0); // semaine en cours (ex. 202648)
            $table->unsignedInteger('week_kills')->default(0);
            $table->timestamps();
        });
        Schema::create('guild_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guild_id')->constrained('guilds')->cascadeOnDelete();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('week')->default(0);
            $table->unsignedInteger('week_kills')->default(0);
            $table->unsignedInteger('claimed_week')->nullable(); // prime de la semaine déjà récupérée
            $table->timestamps();
        });
        Schema::create('guild_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guild_id')->constrained('guilds')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('text', 200);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guild_messages');
        Schema::dropIfExists('guild_members');
        Schema::dropIfExists('guilds');
    }
};
