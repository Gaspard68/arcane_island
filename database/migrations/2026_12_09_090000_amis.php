<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module « amis » : stand de vente perso (prix fixe, même si le vendeur est hors ligne),
 * parrainage (un code par compte, une récompense par paire) et livre d'or de la maison.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Stand de vente : 6 objets au plus, à prix fixe ; l'acheteur reçoit l'objet par courrier, le vendeur l'argent
        Schema::create('stalls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('seller_pseudo', 40);
            $table->string('kind', 12);
            $table->string('key', 40);
            $table->unsignedInteger('qty');
            $table->string('label', 60);
            $table->unsignedBigInteger('price');
            $table->foreignId('buyer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('buyer_pseudo', 40)->nullable();
            $table->timestamp('sold_at')->nullable();
            $table->timestamp('closed_at')->nullable(); // retiré par le vendeur
            $table->timestamps();
            $table->index(['seller_id', 'sold_at']);
        });

        // Parrainage : le code de chaque compte, et qui a parrainé qui
        Schema::table('users', function (Blueprint $table) {
            $table->string('ref_code', 12)->nullable()->unique();
        });
        Schema::create('referrals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('godfather_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('godson_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->timestamp('rewarded_at')->nullable();
            $table->timestamps();
        });

        // Livre d'or : les visiteurs d'une maison y laissent un petit mot
        Schema::create('guestbook', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->string('author_pseudo', 40);
            $table->string('text', 120);
            $table->timestamps();
            $table->index(['owner_id', 'id']);
            $table->index(['author_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guestbook');
        Schema::dropIfExists('referrals');
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['ref_code']);
            $table->dropColumn('ref_code');
        });
        Schema::dropIfExists('stalls');
    }
};
