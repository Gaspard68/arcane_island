<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 10 : journal d'amitié, rendez-vous entre amis et mercis. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('friend_pages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('friendship_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('kind', 10); // boss, photo
            $t->string('key', 40)->nullable(); // le boss, ou « photo12 »
            $t->unsignedInteger('n')->default(1);
            $t->string('text', 80)->nullable();
            $t->longText('photo')->nullable();
            $t->timestamps();
            $t->unique(['friendship_id', 'key']);
        });
        Schema::create('meetups', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('text', 60);
            $t->string('place', 40)->nullable(); // l'île du rendez-vous
            $t->dateTime('at')->index();
            $t->boolean('warned')->default(false);
            $t->timestamps();
        });
        Schema::create('meetup_guests', function (Blueprint $t) {
            $t->id();
            $t->foreignId('meetup_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('answer')->nullable(); // vide : pas encore répondu
            $t->unique(['meetup_id', 'user_id']);
        });
        Schema::create('thanks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('from_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('to_id')->constrained('users')->cascadeOnDelete();
            $t->date('day');
            $t->timestamp('created_at')->nullable()->index();
            $t->unique(['from_id', 'to_id', 'day']);
        });
    }

    public function down(): void
    {
        foreach (['thanks', 'meetup_guests', 'meetups', 'friend_pages'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
