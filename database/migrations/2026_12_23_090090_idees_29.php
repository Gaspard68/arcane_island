<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Les nouvelles idées de décembre 2026 qui passent par le serveur : codes cadeaux, parcours et quêtes créés par les joueurs,
 * mur de graffitis, jeux de plateau à deux (échecs, bataille navale, pierre-feuille-ciseaux), montures à louer, cartes postales,
 * et deux nouveaux jeux de groupe (tir à la corde, imposteur) qui rangent leur état dans party_games.data.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gift_codes', function (Blueprint $t) {
            $t->id();
            $t->string('code', 24)->unique();
            $t->decimal('gold', 20, 2)->default(0);
            $t->unsignedBigInteger('power')->default(0);
            $t->json('items')->nullable();
            $t->string('note', 200)->nullable(); // le mot qui accompagne le cadeau
            $t->unsignedInteger('max_uses')->nullable(); // vide : tout le monde peut le prendre
            $t->unsignedInteger('uses')->default(0);
            $t->string('by_pseudo', 32);
            $t->timestamp('ends_at'); // date limite choisie par l'admin
            $t->timestamp('stopped_at')->nullable(); // arrêté avant la date limite
            $t->timestamps();
        });
        Schema::create('gift_code_uses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('code_id')->constrained('gift_codes')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['code_id', 'user_id']); // une seule fois par joueur
        });
        Schema::create('creations', function (Blueprint $t) {
            $t->id();
            $t->string('kind', 10); // parcours, quete
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('name', 40);
            $t->json('data');
            $t->string('status', 10)->default('on'); // wait (un admin doit valider), on, refused, done (plus de récompense)
            $t->unsignedBigInteger('reward')->default(0); // quête : argent pour chaque joueur
            $t->unsignedInteger('places')->default(0); // quête : récompenses encore dans la caisse
            $t->unsignedInteger('plays')->default(0); // joueurs qui l'ont fini
            $t->unsignedInteger('stars')->default(0); // somme des notes
            $t->unsignedInteger('votes')->default(0);
            $t->timestamps();
            $t->index(['kind', 'status']);
        });
        Schema::create('creation_marks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('creation_id')->constrained('creations')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->unsignedInteger('best_ms')->nullable(); // parcours : meilleur temps
            $t->unsignedTinyInteger('stars')->nullable();
            $t->timestamp('done_at')->nullable();
            $t->timestamps();
            $t->unique(['creation_id', 'user_id']);
        });
        Schema::create('wall_tiles', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('month'); // ex. 202612 (heure de Paris)
            $t->unsignedSmallInteger('slot');
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('pixels', 144); // 12 × 12 couleurs (0 à f)
            $t->timestamps();
            $t->unique(['month', 'slot']);
            $t->unique(['month', 'user_id']); // un petit carré par joueur
        });
        Schema::create('board_games', function (Blueprint $t) {
            $t->id();
            $t->string('type', 10); // echecs, naval, pfc
            $t->foreignId('a_id')->constrained('users')->cascadeOnDelete(); // celui qui invite
            $t->foreignId('b_id')->constrained('users')->cascadeOnDelete();
            $t->string('status', 10)->default('invite'); // invite, on, done
            $t->json('state');
            $t->unsignedBigInteger('turn_id')->nullable(); // à qui de jouer (vide : les deux)
            $t->unsignedBigInteger('winner_id')->nullable(); // vide quand c'est fini : égalité
            $t->timestamps();
        });
        Schema::create('mount_rentals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->string('uid', 40); // la monture dans la partie du propriétaire
            $t->string('name', 60);
            $t->json('mount');
            $t->unsignedBigInteger('price');
            $t->foreignId('renter_id')->nullable()->constrained('users')->cascadeOnDelete();
            $t->timestamp('ends_at')->nullable(); // retour tout seul au bout d'une heure
            $t->timestamps();
        });
        Schema::create('postcards', function (Blueprint $t) {
            $t->id();
            $t->foreignId('to_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('from_id')->constrained('users')->cascadeOnDelete();
            $t->string('from_pseudo', 32);
            $t->string('text', 160);
            $t->mediumText('image');
            $t->timestamps();
        });
        Schema::table('party_games', fn (Blueprint $t) => $t->json('data')->nullable());
    }

    public function down(): void
    {
        Schema::table('party_games', fn (Blueprint $t) => $t->dropColumn('data'));
        foreach (['postcards', 'mount_rentals', 'board_games', 'wall_tiles', 'creation_marks', 'creations', 'gift_code_uses', 'gift_codes'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
