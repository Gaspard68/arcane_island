<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Commandes admin de décembre 2026 : réglages du serveur (maintenance, tchat au ralenti, îles fermées, bonus, règles des îles),
 * choses posées dans les mondes (décors, personnages, monstres), animations en direct (quiz, trésor, boss, tirage, compte à rebours),
 * questions aux admins, demandes de pardon, appareils (comptes liés), joueurs à surveiller, aide-admins.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('server_settings', function (Blueprint $t) {
            $t->string('key', 20)->primary();
            $t->json('value');
            $t->timestamps();
        });
        Schema::create('world_things', function (Blueprint $t) {
            $t->id();
            $t->string('world', 60)->index();
            $t->string('kind', 10); // decor, pnj, monstre
            $t->float('x');
            $t->float('z');
            $t->float('rot')->default(0);
            $t->json('data');
            $t->string('by_pseudo', 32);
            $t->timestamps();
        });
        Schema::create('live_shows', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('session_id')->nullable(); // vide : tout le serveur
            $t->string('type', 10); // quiz, tresor, boss, tirage, rebours
            $t->json('data');
            $t->json('gift')->nullable(); // {gold, power, items}
            $t->json('result')->nullable();
            $t->string('status', 6)->default('on')->index(); // on, done, stop
            $t->unsignedBigInteger('starts_ms');
            $t->unsignedBigInteger('ends_ms');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('by_pseudo', 32);
            $t->timestamps();
        });
        Schema::create('live_plays', function (Blueprint $t) {
            $t->id();
            $t->foreignId('show_id')->constrained('live_shows')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->unsignedInteger('score')->default(0); // quiz : réponse choisie ; boss : coups donnés
            $t->unsignedBigInteger('at_ms');
            $t->timestamps();
            $t->unique(['show_id', 'user_id']);
        });
        Schema::create('admin_questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('text', 500);
            $t->string('status', 6)->default('new')->index(); // new, open (en cours), done (réglée)
            $t->string('reply', 500)->nullable();
            $t->string('handled_by', 32)->nullable();
            $t->timestamps();
        });
        Schema::create('ban_appeals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamp('banned_until'); // une seule demande par ban
            $t->string('text', 500);
            $t->string('status', 6)->default('new')->index(); // new, yes, no
            $t->string('handled_by', 32)->nullable();
            $t->timestamps();
        });
        Schema::create('player_devices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('device', 64)->index(); // numéro au hasard gardé par le navigateur (haché ici)
            $t->timestamps();
            $t->unique(['user_id', 'device']);
        });
        Schema::create('player_watches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('admin_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['admin_id', 'user_id']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->boolean('is_mod')->default(false)); // aide-admin
        Schema::table('admin_gifts', fn (Blueprint $t) => $t->string('batch', 20)->nullable()->index()); // cadeau à tous : pour pouvoir l'annuler
        Schema::table('guest_gifts', fn (Blueprint $t) => $t->string('batch', 20)->nullable()->index());
    }

    public function down(): void
    {
        foreach (['guest_gifts', 'admin_gifts'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropIndex(['batch']);
                $t->dropColumn('batch');
            });
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('is_mod'));
        foreach (['player_watches', 'player_devices', 'ban_appeals', 'admin_questions', 'live_plays', 'live_shows', 'world_things', 'server_settings'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
