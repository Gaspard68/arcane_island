<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.263 : la course du jour (le plus de monstres battus en 3 minutes) et son classement. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_runs', function (Blueprint $t) {
            $t->id();
            $t->string('day', 10); // 2026-12-27
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->unsignedInteger('best')->default(0);
            $t->unsignedSmallInteger('runs')->default(0);
            $t->timestamp('started_at')->nullable(); // la course en cours (le serveur vérifie qu'elle a bien duré 3 minutes)
            $t->timestamps();
            $t->unique(['day', 'user_id']);
            $t->index(['day', 'best']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_runs');
    }
};
