<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 9 : cadeaux à plusieurs (chacun met de l'argent et un mot) et cartes au trésor pour un ami. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('group_gifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('owner_pseudo', 40);
            $t->foreignId('to_id')->constrained('users')->cascadeOnDelete();
            $t->string('to_pseudo', 40);
            $t->string('occasion', 60);
            $t->timestamp('sent_at')->nullable();
            $t->timestamps();
            $t->index(['sent_at', 'created_at']);
        });
        Schema::create('group_gift_parts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('gift_id')->constrained('group_gifts')->cascadeOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('pseudo', 40);
            $t->unsignedBigInteger('gold');
            $t->string('word', 80);
            $t->timestamps();
            $t->unique(['gift_id', 'user_id']);
        });
        Schema::create('treasure_maps', function (Blueprint $t) {
            $t->id();
            $t->foreignId('from_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('from_pseudo', 40);
            $t->foreignId('to_id')->constrained('users')->cascadeOnDelete();
            $t->string('world', 60);
            $t->integer('x');
            $t->integer('z');
            $t->text('map'); // le dessin : la côte, les repères et le chemin
            $t->string('note', 80);
            $t->unsignedBigInteger('gold')->default(0);
            $t->text('items')->nullable();
            $t->timestamp('found_at')->nullable();
            $t->timestamps();
            $t->index(['to_id', 'found_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('treasure_maps');
        Schema::dropIfExists('group_gift_parts');
        Schema::dropIfExists('group_gifts');
    }
};
