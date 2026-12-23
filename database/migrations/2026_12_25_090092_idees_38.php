<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Idées de Noël 2026 : records des nouveaux jeux, élection du maire (chaque mois), maison en colocation, cadeaux emballés,
 * bracelets d'amitié, histoires qui font peur, photo de classe de la saison.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_scores', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('game', 12);
            $t->unsignedInteger('period')->default(0); // numéro de la semaine pour les jeux qui changent chaque semaine, sinon 0
            $t->unsignedInteger('score');
            $t->timestamps();
            $t->unique(['user_id', 'game', 'period']);
            $t->index(['game', 'period', 'score']);
        });
        Schema::create('village_elections', function (Blueprint $t) {
            $t->id();
            $t->foreignId('village_id')->constrained()->cascadeOnDelete();
            $t->unsignedInteger('month'); // 202612
            $t->timestamp('closes_at')->index();
            $t->foreignId('mayor_id')->nullable()->constrained('users')->nullOnDelete();
            $t->boolean('was_adjoint')->default(false); // déjà adjoint avant d'être élu : il le reste après
            $t->string('status', 6)->default('vote'); // vote, maire (en fonction), fini
            $t->string('fete', 10)->nullable();
            $t->timestamp('fete_at')->nullable();
            $t->timestamps();
            $t->unique(['village_id', 'month']);
        });
        Schema::create('village_votes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('election_id')->constrained('village_elections')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('for_id')->constrained('users')->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['election_id', 'user_id']);
        });
        Schema::create('shared_homes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->string('name', 32);
            $t->json('living'); // les objets du salon, posés par tous
            $t->timestamps();
        });
        Schema::create('shared_home_members', function (Blueprint $t) {
            $t->id();
            $t->foreignId('home_id')->constrained('shared_homes')->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('room')->nullable(); // vide : invité, pas encore venu
            $t->json('decor')->nullable(); // les objets de sa chambre
            $t->timestamps();
            $t->unique(['home_id', 'user_id']);
            $t->unique(['home_id', 'room']);
        });
        Schema::create('bracelets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('from_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('to_id')->constrained('users')->cascadeOnDelete();
            $t->json('from_colors');
            $t->json('to_colors')->nullable(); // vide : l'autre moitié n'est pas encore tressée
            $t->timestamps();
            $t->unique(['from_id', 'to_id']);
        });
        Schema::create('stories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->string('title', 40);
            $t->string('text', 1200);
            $t->timestamps();
        });
        Schema::create('class_photos', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('season'); // 202612
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('pseudo', 32);
            $t->json('look');
            $t->timestamps();
            $t->unique(['season', 'user_id']);
        });
        Schema::table('mails', function (Blueprint $t) {
            $t->json('wrap')->nullable(); // cadeau emballé : {paper, ribbon, guess}
        });
    }

    public function down(): void
    {
        Schema::table('mails', fn (Blueprint $t) => $t->dropColumn('wrap'));
        foreach (['class_photos', 'stories', 'bracelets', 'shared_home_members', 'shared_homes', 'village_votes', 'village_elections', 'game_scores'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
