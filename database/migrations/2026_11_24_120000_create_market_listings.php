<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Marché de l'île du Commerce : les objets mis en vente par les joueurs,
     * à leur prix (argent et force), achetables par les autres joueurs.
     */
    public function up(): void
    {
        Schema::create('market_listings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('kind', 16);          // weapon, ore, res, potion
            $table->string('item_key', 40);
            $table->unsignedSmallInteger('level')->default(1); // niveau de l'arme
            $table->unsignedInteger('qty')->default(1);
            $table->unsignedBigInteger('price_gold')->default(0);
            $table->unsignedBigInteger('price_power')->default(0);
            $table->string('status', 10)->default('active')->index(); // active, sold, cancelled
            $table->foreignId('buyer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('sold_at')->nullable();
            $table->boolean('claimed')->default(false); // le vendeur a récupéré son argent et sa force
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('market_listings');
    }
};
