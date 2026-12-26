<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 9 : corbeille des comptes, ordinateur ouvert avec le téléphone, endroits difficiles. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('trashed_at')->nullable()->index(); // supprimé, mais encore 7 jours dans la corbeille
            $t->string('trashed_by', 32)->nullable(); // le roi qui l'a supprimé ; vide : le joueur lui-même
        });
        Schema::create('device_links', function (Blueprint $t) {
            $t->id();
            $t->string('code', 8)->unique(); // dans le carré à scanner
            $t->string('secret_hash', 64); // seul l'ordinateur qui attend le connaît
            $t->unsignedTinyInteger('num'); // le nombre écrit sur l'ordinateur, à retrouver sur le téléphone
            $t->string('choices', 20);
            $t->string('device', 60);
            $t->string('ip_hash', 64);
            $t->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $t->timestamp('created_at')->index();
        });
        Schema::create('hard_spots', function (Blueprint $t) {
            $t->id();
            $t->date('week'); // jamais le joueur : seulement la semaine et l'endroit
            $t->string('world', 60);
            $t->string('kind', 6);
            $t->smallInteger('x');
            $t->smallInteger('z');
            $t->string('by', 40)->default('');
            $t->unsignedInteger('n')->default(0);
            $t->unique(['week', 'world', 'kind', 'x', 'z', 'by']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hard_spots');
        Schema::dropIfExists('device_links');
        Schema::table('users', function (Blueprint $t) {
            $t->dropIndex(['trashed_at']);
            $t->dropColumn(['trashed_at', 'trashed_by']);
        });
    }
};
