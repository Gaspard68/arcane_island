<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.192 : mots interdits du tchat (choisis par les rois) et record de joueurs connectés en même temps, jour par jour. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('banned_words', function (Blueprint $table) {
            $table->id();
            $table->string('word', 100);
            $table->unsignedInteger('minutes')->nullable(); // durée du ban ; vide = définitif
            $table->boolean('active')->default(true); // interdit (true) ou autorisé pour le moment (false)
            $table->string('created_by', 32);
            $table->unsignedInteger('hits')->default(0); // combien de fois il a été bloqué
            $table->timestamps();
        });
        Schema::create('online_peaks', function (Blueprint $table) {
            $table->id();
            $table->date('day')->unique();
            $table->unsignedInteger('accounts')->default(0);
            $table->unsignedInteger('guests')->default(0);
            $table->unsignedInteger('total')->default(0);
            $table->timestamp('accounts_at')->nullable();
            $table->timestamp('total_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('online_peaks');
        Schema::dropIfExists('banned_words');
    }
};
