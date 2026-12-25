<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 7 : le temps passé sur chaque île, jour par jour, et le bilan de la semaine écrit chaque dimanche pour les rois. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('island_minutes', function (Blueprint $t) {
            $t->id();
            $t->date('day'); // heure de Paris
            $t->string('world', 60);
            $t->unsignedInteger('minutes')->default(0); // minutes jouées, tous les joueurs ensemble
            $t->unique(['day', 'world']);
        });
        Schema::create('weekly_reports', function (Blueprint $t) {
            $t->id();
            $t->date('week')->unique(); // le lundi de la semaine
            $t->json('data');
            $t->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('weekly_reports');
        Schema::dropIfExists('island_minutes');
    }
};
