<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.231 : le village devient une vraie Base commune : session multijoueur du village, autorisations des visiteurs, marché de 5 stands. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mp_sessions', function (Blueprint $t) {
            $t->unsignedBigInteger('village_id')->nullable()->index();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->unsignedBigInteger('village_prev_session')->nullable();
        });
        Schema::table('village_members', function (Blueprint $t) {
            $t->unsignedBigInteger('earned')->default(0);
            $t->boolean('adjoint')->default(false);
            $t->unsignedInteger('claimed_week')->default(0);
        });
        // coffre commun, niveau du village, défi de la semaine, blason
        Schema::table('villages', function (Blueprint $t) {
            $t->text('bank')->nullable();
            $t->unsignedBigInteger('xp')->default(0);
            $t->unsignedInteger('week')->default(0);
            $t->unsignedInteger('week_kills')->default(0);
            $t->string('emblem', 16)->nullable();
            $t->string('color', 7)->nullable();
        });
        // demandes pour rejoindre un village (le chef et ses adjoints acceptent ou refusent)
        Schema::create('village_requests', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['village_id', 'user_id']);
        });
        // tchat du village et livre d'or des visiteurs
        Schema::create('village_messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('book')->default(false);
            $t->string('text', 300);
            $t->timestamps();
            $t->index(['village_id', 'book', 'id']);
        });
        Schema::create('village_passes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('by_id')->constrained('users')->cascadeOnDelete();
            $t->boolean('permanent')->default(false);
            $t->timestamp('expires_at')->nullable();
            $t->timestamps();
            $t->unique(['village_id', 'user_id']);
        });
        Schema::create('village_stalls', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('slot');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('items');
            $t->timestamps();
            $t->unique(['village_id', 'slot']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('village_messages');
        Schema::dropIfExists('village_requests');
        Schema::dropIfExists('village_stalls');
        Schema::table('villages', fn (Blueprint $t) => $t->dropColumn(['bank', 'xp', 'week', 'week_kills', 'emblem', 'color']));
        Schema::dropIfExists('village_passes');
        Schema::table('village_members', fn (Blueprint $t) => $t->dropColumn(['earned', 'adjoint', 'claimed_week']));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('village_prev_session'));
        Schema::table('mp_sessions', function (Blueprint $t) {
            $t->dropIndex(['village_id']);
            $t->dropColumn('village_id');
        });
    }
};
