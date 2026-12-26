<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Alertes du marché : « préviens-moi quand cet objet est en vente à ce prix ou moins ». */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('market_alerts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('item', 60); // sorte:objet, sans les variantes (doré, nocturne…)
            $t->string('label', 60); // le nom de l'objet, dans la langue de celui qui attend
            $t->unsignedBigInteger('max_gold'); // prix d'un seul exemplaire
            $t->timestamp('told_at')->nullable(); // dernière fois que le joueur a été prévenu
            $t->timestamps();
            $t->unique(['user_id', 'item']);
            $t->index('item');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('market_alerts');
    }
};
