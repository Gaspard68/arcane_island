<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2.64 : les admins peuvent ouvrir la partie d'un invité (copie envoyée par son jeu) et lui envoyer des cadeaux.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            $table->longText('save')->nullable();          // copie de sa partie (envoyée par son jeu)
            $table->timestamp('save_at')->nullable();
            $table->longText('pending_save')->nullable();  // partie modifiée par un admin, que son jeu reprendra
            $table->string('pending_by', 40)->nullable();
        });
        Schema::create('guest_gifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('guest_id')->constrained('guests')->cascadeOnDelete();
            $table->unsignedBigInteger('gold')->default(0);
            $table->unsignedBigInteger('power')->default(0);
            $table->text('items')->nullable();
            $table->string('from_pseudo', 40);
            $table->string('note', 200)->nullable();
            $table->timestamp('claimed_at')->nullable()->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guest_gifts');
        Schema::table('guests', function (Blueprint $table) {
            $table->dropColumn(['save', 'save_at', 'pending_save', 'pending_by']);
        });
    }
};
