<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 10 : annuler un échange à deux, deux codes secrets, animations gardées en modèle et brouillons d'annonce. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mp_trades', function (Blueprint $t) {
            $t->boolean('a_undo')->default(false);
            $t->boolean('b_undo')->default(false);
        });
        Schema::table('users', function (Blueprint $t) {
            $t->string('code1')->nullable(); // deux codes secrets demandés après le mot de passe (comptes des admins)
            $t->string('code2')->nullable();
        });
        Schema::create('show_templates', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('pseudo', 32);
            $t->string('name', 40);
            $t->string('type', 10);
            $t->text('body');
            $t->unsignedInteger('used')->default(0);
            $t->timestamps();
        });
        Schema::create('announcement_drafts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete(); // le dernier roi qui a écrit
            $t->string('text', 200);
            $t->string('sender', 10);
            $t->unsignedSmallInteger('minutes')->default(5);
            $t->string('note', 200)->nullable(); // pourquoi l'autre roi l'a renvoyé
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('announcement_drafts');
        Schema::dropIfExists('show_templates');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['code1', 'code2']));
        Schema::table('mp_trades', fn (Blueprint $t) => $t->dropColumn(['a_undo', 'b_undo']));
    }
};
