<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.209 : signalements de joueurs, prêts d'argent entre joueurs (avec intérêts de retard), coffres partagés entre amis. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('target_id')->constrained('users')->cascadeOnDelete();
            $table->string('reason', 20);
            $table->string('details', 300)->nullable();
            $table->string('status', 10)->default('open')->index(); // open, closed
            $table->string('handled_by', 32)->nullable();
            $table->timestamps();
        });
        Schema::create('loans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lender_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('borrower_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('amount');
            $table->unsignedSmallInteger('days');
            $table->string('status', 10)->default('asked')->index(); // asked, active, done, refused, cancelled
            $table->timestamp('due_at')->nullable();
            $table->boolean('borrower_claimed')->default(false); // l'emprunteur a reçu l'argent
            $table->unsignedBigInteger('repaid')->default(0);
            $table->unsignedBigInteger('interest_taken')->default(0); // intérêts déjà pris sur le compte de l'emprunteur
            $table->unsignedBigInteger('lender_pending')->default(0); // remboursements + intérêts pas encore reçus par le prêteur
            $table->timestamp('done_at')->nullable();
            $table->timestamps();
        });
        Schema::create('shared_chests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('a_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('b_id')->constrained('users')->cascadeOnDelete();
            $table->text('items');
            $table->timestamps();
            $table->unique(['a_id', 'b_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shared_chests');
        Schema::dropIfExists('loans');
        Schema::dropIfExists('player_reports');
    }
};
