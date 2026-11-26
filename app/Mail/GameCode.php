<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Email avec un code à 6 chiffres (confirmer son adresse, ou changer son mot de passe oublié). */
class GameCode extends Mailable
{
    public function __construct(public string $pseudo, public string $code, public string $purpose, public string $email = '') {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->purpose === 'reset'
            ? 'Arcane Island : ton code pour changer de mot de passe'
            : 'Arcane Island : ton code pour confirmer ton email');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.code', text: 'mail.code-text', with: ['digits' => str_split($this->code)]);
    }
}
