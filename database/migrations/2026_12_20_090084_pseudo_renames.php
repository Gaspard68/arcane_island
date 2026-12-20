<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.222 : pseudo changé par un admin : on garde l'ancien, pour dire le nouveau à qui se connecte avec l'ancien (et le bon mot de passe). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pseudo_renames', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('old_pseudo', 32);
            $t->string('old_lower', 32)->index();
            $t->string('by', 32);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pseudo_renames');
    }
};
