<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 10 : le village des îles, qui grandit avec un vote par mois. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('town_votes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->char('month', 7); // 2027-01
            $t->string('choice', 12);
            $t->timestamps();
            $t->unique(['user_id', 'month']);
            $t->index('month');
        });
        Schema::create('town_works', function (Blueprint $t) {
            $t->id();
            $t->string('kind', 12)->unique();
            $t->char('month', 7)->unique();
            $t->unsignedInteger('votes');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('town_works');
        Schema::dropIfExists('town_votes');
    }
};
