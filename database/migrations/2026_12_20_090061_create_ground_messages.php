<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Brouillon 61 : messages au sol (un petit mot posé à un endroit d'un monde, 7 jours). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ground_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('pseudo', 32);
            $table->string('world', 40);
            $table->float('x');
            $table->float('z');
            $table->string('text', 80);
            $table->unsignedSmallInteger('reports')->default(0);
            $table->timestamps();
            $table->index(['world', 'created_at']);
            $table->index(['user_id', 'created_at']);
        });
        Schema::create('ground_message_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained('ground_messages')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['message_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ground_message_reports');
        Schema::dropIfExists('ground_messages');
    }
};
