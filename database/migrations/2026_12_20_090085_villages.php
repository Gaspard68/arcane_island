<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.229 : villages entre amis : une grande île commune où chaque membre a sa maison, et des notes données aux maisons des autres. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('villages', function (Blueprint $t) {
            $t->id();
            $t->string('name', 32);
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
        });
        Schema::create('village_members', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('slot');
            $t->text('house')->nullable();
            $t->timestamps();
            $t->unique(['village_id', 'slot']);
        });
        Schema::create('village_invites', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('by_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['village_id', 'user_id']);
        });
        Schema::create('village_ratings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('rater_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('target_id')->constrained('users')->cascadeOnDelete();
            $t->unsignedTinyInteger('stars');
            $t->timestamps();
            $t->unique(['village_id', 'rater_id', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('village_ratings');
        Schema::dropIfExists('village_invites');
        Schema::dropIfExists('village_members');
        Schema::dropIfExists('villages');
    }
};
