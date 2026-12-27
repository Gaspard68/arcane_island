<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 11 : l'île que tout le serveur construit, et les concours de la semaine (citrouille géante, bonshommes de neige). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('island_works', function (Blueprint $t) {
            $t->id();
            $t->unsignedTinyInteger('part')->unique();
            $t->unsignedInteger('week'); // 202702
            $t->unsignedInteger('wood')->default(0);
            $t->unsignedInteger('stone')->default(0);
            $t->timestamp('done_at')->nullable();
            $t->timestamps();
        });
        Schema::create('island_givers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('part');
            $t->unsignedInteger('wood')->default(0);
            $t->unsignedInteger('stone')->default(0);
            $t->timestamps();
            $t->unique(['part', 'user_id']);
        });
        Schema::create('week_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 12);
            $t->unsignedInteger('week');
            $t->unsignedInteger('score')->default(0);
            $t->string('data', 120)->nullable();
            $t->boolean('won')->default(false);
            $t->timestamps();
            $t->unique(['kind', 'week', 'user_id']);
            $t->index(['kind', 'week', 'score']);
        });
        Schema::create('week_votes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('entry_id')->constrained('week_entries')->cascadeOnDelete();
            $t->unsignedInteger('week');
            $t->timestamps();
            $t->unique(['user_id', 'week']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('week_votes');
        Schema::dropIfExists('week_entries');
        Schema::dropIfExists('island_givers');
        Schema::dropIfExists('island_works');
    }
};
