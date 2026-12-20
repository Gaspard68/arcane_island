<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.221 : notification personnalisée envoyée par un admin à un joueur (depuis la fiche Infos), aussi sur son téléphone (Web Push). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_notifications', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('emoji', 16)->nullable();
            $t->string('title', 80)->nullable();
            $t->string('text', 500);
            $t->string('color', 7)->nullable();
            $t->string('by', 32);
            $t->timestamp('seen_at')->nullable();
            $t->timestamps();
            $t->index(['user_id', 'seen_at']);
        });
        // vraies notifications sur le téléphone (Web Push) : un abonnement par appareil
        Schema::create('push_subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('hash', 64)->unique();
            $t->text('endpoint');
            $t->timestamps();
        });
        Schema::create('app_keys', function (Blueprint $t) {
            $t->id();
            $t->string('name', 40)->unique();
            $t->text('value');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_keys');
        Schema::dropIfExists('push_subscriptions');
        Schema::dropIfExists('player_notifications');
    }
};
