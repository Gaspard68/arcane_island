<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module « social » : courrier entre joueurs (même hors ligne), hôtel des ventes (enchères),
 * concours de la semaine (maisons et compagnons) et duels amicaux.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Courrier : une lettre, avec de l'argent et/ou des objets à récupérer une seule fois
        Schema::create('mails', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete(); // destinataire
            $table->foreignId('from_user_id')->nullable()->constrained('users')->nullOnDelete(); // vide = courrier du jeu
            $table->string('from_pseudo', 40);
            $table->string('text', 200)->default('');
            $table->unsignedBigInteger('gold')->default(0);
            $table->json('items')->nullable(); // [{kind, key, qty, label}]
            $table->timestamp('read_at')->nullable();
            $table->timestamp('claimed_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'id']);
        });

        // Hôtel des ventes : un objet mis aux enchères pour 1 h, 6 h ou 24 h
        Schema::create('auctions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('seller_pseudo', 40);
            $table->string('kind', 12);
            $table->string('key', 40);
            $table->unsignedInteger('qty');
            $table->string('label', 60);
            $table->unsignedBigInteger('start_price');
            $table->unsignedBigInteger('bid')->default(0); // meilleure offre (0 = aucune)
            $table->foreignId('bidder_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('bidder_pseudo', 40)->nullable();
            $table->unsignedInteger('bids')->default(0);
            $table->timestamp('ends_at')->index();
            $table->timestamp('settled_at')->nullable();
            $table->timestamps();
        });
        Schema::create('auction_bids', function (Blueprint $table) {
            $table->id();
            $table->foreignId('auction_id')->constrained('auctions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('amount');
            $table->timestamps();
            $table->index(['user_id', 'auction_id']);
        });

        // Concours de la semaine (semaine ISO, ex. 202649) : maisons et compagnons
        Schema::create('contest_entries', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('week');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->json('pet'); // {name, u, gold, lvl}
            $table->timestamps();
            $table->unique(['week', 'user_id']);
        });
        Schema::create('contest_votes', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('week');
            $table->string('category', 12); // maison | compagnon
            $table->foreignId('voter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('target_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['week', 'category', 'voter_id']);
            $table->index(['week', 'category', 'target_id']);
        });
        Schema::create('contest_claims', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('week');
            $table->string('category', 12);
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('rank');
            $table->unsignedBigInteger('prize');
            $table->timestamps();
            $table->unique(['week', 'category', 'user_id']);
        });

        // Duels amicaux entre deux joueurs d'une même session : le serveur garde la vie des deux (en %)
        Schema::create('duels', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('session_id');
            $table->foreignId('a_id')->constrained('users')->cascadeOnDelete(); // celui qui défie
            $table->foreignId('b_id')->constrained('users')->cascadeOnDelete();
            $table->string('a_pseudo', 40);
            $table->string('b_pseudo', 40);
            $table->string('status', 10)->default('pending'); // pending | fighting | done | refused | expired
            $table->float('a_hp')->default(100);
            $table->float('b_hp')->default(100);
            $table->unsignedBigInteger('a_hit_ms')->default(0); // dernier coup (anti-triche : pas trop de coups par seconde)
            $table->unsignedBigInteger('b_hit_ms')->default(0);
            $table->unsignedBigInteger('winner_id')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->index(['a_id', 'status']);
            $table->index(['b_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('duels');
        Schema::dropIfExists('contest_claims');
        Schema::dropIfExists('contest_votes');
        Schema::dropIfExists('contest_entries');
        Schema::dropIfExists('auction_bids');
        Schema::dropIfExists('auctions');
        Schema::dropIfExists('mails');
    }
};
