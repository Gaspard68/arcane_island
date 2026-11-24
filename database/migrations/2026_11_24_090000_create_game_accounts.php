<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Comptes du jeu : un pseudo unique (l'e-mail devient facultatif)
     * et une sauvegarde de partie par joueur.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('pseudo', 32)->nullable()->unique()->after('id');
            $table->string('email')->nullable()->change();
        });

        Schema::create('game_saves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->longText('data');
            $table->unsignedBigInteger('saved_at')->default(0); // horodatage (ms) envoyé par le jeu
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_saves');

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['pseudo']);
            $table->dropColumn('pseudo');
        });
    }
};
